# Research: Best Free Methods to Fetch Indian Trains (3000+) & Stations (7000+)

**Date:** 2026-08-10  
**Goal:** Populate local database for train tracking app without manual entry  
**Current State:** `lib/trains-db.ts` has ~90 manually entered trains

---

## Executive Summary

| Rank | Source | Trains | Stations | Cost | Freshness | Integration Difficulty |
|------|--------|--------|----------|------|-----------|----------------------|
| **1** | **datameet/railways (GitHub)** | ~3600+ | ~7000+ | Free (CC0) | 2016 data, needs augmentation | **Easy** - direct JSON download |
| **2** | **RailRadar API** | All | All | Free (50 req/day) | Live/current | **Medium** - API integration |
| **3** | **NTES search() bulk** | All | ~8000+ | Free | Live/current | **Medium** - paginated scraping |
| **4** | **Kaggle Indian Railways** | 13K+ | 8K+ | Free (account req) | Recent | **Easy** - CSV download |
| **5** | **sivab193/indian-rail (TAG PDFs)** | 3600+ | 7000+ | Free | Official timetable | **Hard** - PDF parsing |
| **6** | **IndianRailAPI.com** | All | All | Free tier (limited) | Live | **Medium** - API with auth |
| **7** | **NTES + brute-force enumeration** | 3000-13000 | 8000+ | Free | Live | **Hard** - requires train number ranges |

---

## Detailed Analysis

### 1. datameet/railways (GitHub) — RECOMMENDED PRIMARY

**URL:** https://github.com/datameet/railways  
**License:** CC0 (Public Domain)  
**Stars:** 154 | **Forks:** 59

**What's in it:**
- `trains.json` — GeoJSON FeatureCollection of all trains with properties: number, name, from/to station, classes, zone, type
- `stations.json` — GeoJSON FeatureCollection of all stations with: code, name, zone, state, coordinates
- `schedules.json` — Array of train stops with arrival/departure times

**Data Quality:**
- Data gathered by Sanjay and Sajjad (datameet community)
- Sourced from official Indian Railways data
- **Caveat:** Last updated ~2016 — train numbers and names may have changed
- Missing some newer trains (Vande Bharat, Tejas, etc.)

**Integration:**
```bash
# One-liner to fetch all three files
curl -L https://raw.githubusercontent.com/datameet/railways/master/trains.json > trains.json
curl -L https://raw.githubusercontent.com/datameet/railways/master/stations.json > stations.json
curl -L https://raw.githubusercontent.com/datameet/railways/master/schedules.json > schedules.json
```

**Station record format:**
```json
{
  "geometry": { "type": "Point", "coordinates": [75.4516454, 27.2520587] },
  "properties": {
    "state": "Rajasthan",
    "code": "BDHL",
    "name": "Badhal",
    "zone": "NWR",
    "address": "Kishangarh Renwal, Rajasthan"
  }
}
```

**Train record format:**
```json
{
  "properties": {
    "number": "01101",
    "name": "Mumbai LTT - Gwalior (Weekly) Special",
    "from_station_code": "LTT",
    "to_station_code": "GWL",
    "from_station_name": "LOKMANYA TILAK TERM",
    "to_station_name": "GWALIOR JN",
    "type": "Exp",
    "classes": "",
    "sleeper": true, "first_ac": true, "second_ac": true, "third_ac": true, "chair_car": true,
    "zone": "CR",
    "distance": 1216,
    "duration_h": 23, "duration_m": 45,
    "departure": "15:50:00", "arrival": "15:35:00",
    "return_train": "01102"
  }
}
```

**Verdict:** Best starting point. ~7000 stations with coordinates is invaluable. Need to augment with newer trains via API.

---

### 2. RailRadar API — RECOMMENDED FOR LIVE DATA

**URL:** https://railradar.in/docs  
**Base URL:** `https://api.railradar.in/v1`  
**License:** Free tier available (50 req/day, 10 req/min burst)

**Key Endpoints for Bulk Fetch:**
```
GET /v1/lookup/trains     — Flat number → name map (ALL trains)
GET /v1/lookup/stations   — Flat code → name map (ALL stations)
GET /v1/stations/{code}/trains  — All trains halting at a station
```

**The `/lookup/trains` endpoint is the gold mine** — returns a flat map of ALL train numbers to names. This alone gives you the complete train list.

**Integration:**
```typescript
const response = await fetch('https://api.railradar.in/v1/lookup/trains', {
  headers: { 'Authorization': 'Bearer rr_live_YOUR_KEY' }
});
const data = await response.json();
// data.data = { "12301": "KOLKATA RAJDHANI", "12302": "NEW DELHI RAJDHANI", ... }
```

**Free Tier Limits:**
- 50 requests/day
- 10 requests/minute burst
- Sufficient for initial seed + periodic refresh

**Verdict:** Best for getting complete, current train list. The lookup endpoints return ALL trains/stations in single calls. Pair with datameet for station coordinates.

---

### 3. NTES Bulk Enumeration

**URL:** https://enquiry.indianrail.gov.in  
**Your existing code:** `lib/ntes.ts`

**NTES has a `search()` method** that returns trains matching a query. The Python `ntes-client` library (PyPI: `ntes-client`) documents this well.

**Strategy:** Enumerate train numbers in known ranges:
- 12000-12999 (Superfast/Mail)
- 13000-13999 (Passenger)
- 14000-14999 (MEMU/EMU)
- 15000-15999 (Express)
- 16000-16999 (Express)
- 17000-17999 (Passenger)
- 18000-18999 (MEMU)
- 19000-19999 (Passenger)
- 20000-20999 (Vande Bharat/Special)
- 22000-22999 (Rajdhani/Shatabdi/Special)
- 50000-59999 (Passenger/MEMU/DEMU)
- 00001-09999 (Special/Maintenance)

**Approach:**
```typescript
// For each number in range, call NTES search
// Filter: if search returns results, train exists
// Track: number, name, source, destination
```

**Limitations:**
- No "list all trains" endpoint exists
- Must enumerate ~15,000+ numbers to find ~3,600 active trains
- Rate limiting concerns (5 concurrent max in your code)
- ~15,000 API calls needed (2-3 hours with rate limiting)
- Some numbers are retired/unused

**Verdict:** Doable but slow. Best used as a gap-filler after other sources.

---

### 4. Kaggle Indian Railways Dataset

**URL:** https://www.kaggle.com/datasets/sripaadsrinivasan/indian-railways-dataset  
**License:** CC0/Public Domain  
**Requires:** Free Kaggle account

**Contents (based on description):**
- 13,000+ trains
- 8,000+ stations
- Routes, schedules, fare data
- Recent data (maintained by community)

**Integration:**
```bash
# Install Kaggle CLI
pip install kaggle

# Download dataset
kaggle datasets download -d sripaadsrinivasan/indian-railways-dataset
unzip indian-railways-dataset.zip
```

**Verdict:** Excellent supplementary source. Download CSVs and merge with datameet data.

---

### 5. sivab193/indian-rail (TAG PDF Parser)

**URL:** https://github.com/sivab193/indian-rail  
**What it does:** Parses official "Trains at a Glance" (TAG) PDF timetables into SQLite

**Components:**
- `download_pdfs.py` — Downloads 97 timetable PDFs from Indian Railways
- `extract_and_test_master.py` — Parses Station Code Index and Train Number Index
- `extract_all_schedules.py` — Extracts all schedules from 97 PDFs
- Output: `tag_production_dump.sql` (SQLite database)

**Results:** 3,600+ trains, 7,000+ stations with full schedules

**API Server:** Also provides a REST API (Hono.js on Cloudflare Workers)
- Live at: `https://train.siv19.dev`
- OpenAPI spec available

**Integration:**
```bash
git clone https://github.com/sivab193/indian-rail.git
cd indian-rail
python3 -m venv venv
source venv/bin/activate
pip install pdfplumber pandas
python extract_and_test_master.py
python extract_all_schedules.py
# Output: tag_production_dump.sql
```

**Verdict:** Most comprehensive official data extraction. But requires PDF parsing expertise. The pre-built SQL dump is the real value — can be imported directly.

---

### 6. IndianRailAPI.com

**URL:** https://indianrailapi.com  
**Free Tier:** Yes (limited requests)  
**Status:** Currently under maintenance

**Endpoints relevant to bulk fetch:**
- `/api-collection/autocomplete-station` — Station search
- `/api-collection/station-name-to-code` — All station codes
- `/api-collection/train-no-information` — Train details
- `/api-collection/auto-complete-train-information` — Train search

**Verdict:** Under maintenance currently. Not reliable for initial seed.

---

### 7. data.gov.in (Government Open Data)

**URL:** https://data.gov.in  
**Note:** Referenced by `itzmeanjan/indian-railway` repo as data source

**Available datasets:**
- Indian Railways time tables
- Station data
- Train schedules

**Caveat:** Requires account, data may be outdated, download process is cumbersome.

---

## Recommended Implementation Plan

### Phase 1: Immediate Seed (1-2 hours)

**Step 1:** Download datameet/railways JSON files (station coordinates + basic train list)
```bash
# Add to scripts/seed-stations.ts
curl -L https://raw.githubusercontent.com/datameet/railways/master/stations.json -o data/stations-raw.json
curl -L https://raw.githubusercontent.com/datameet/railways/master/trains.json -o data/trains-raw.json
```

**Step 2:** Download Kaggle dataset for comprehensive train list
```bash
kaggle datasets download -d sripaadsrinivasan/indian-railways-dataset -p data/
```

**Step 3:** Merge and deduplicate into `lib/trains-db.ts` format

### Phase 2: Live augmentation via RailRadar (2-3 hours)

**Step 1:** Sign up at https://railradar.in/developers  
**Step 2:** Get API key  
**Step 3:** Fetch `/lookup/trains` and `/lookup/stations`  
**Step 4:** Merge with seed data, update any name/number changes

### Phase 3: NTES Gap-Filling (Optional, 4-8 hours)

Only needed if RailRadar doesn't cover edge cases. Enumerate train number ranges via NTES `search()`.

---

## Code Pattern: Seed Script

```typescript
// scripts/seed-trains-db.ts
import fs from 'fs';

interface TrainEntry {
  number: string;
  name: string;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
}

interface StationEntry {
  code: string;
  name: string;
  state: string;
  zone: string;
  latitude: number;
  longitude: number;
}

async function seedFromDatameet(): Promise<{ trains: TrainEntry[], stations: StationEntry[] }> {
  // Fetch trains.json
  const trainsRaw = JSON.parse(fs.readFileSync('data/trains-raw.json', 'utf-8'));
  const trains: TrainEntry[] = trainsRaw.features.map((f: any) => ({
    number: f.properties.number,
    name: f.properties.name,
    from: f.properties.from_station_name,
    fromCode: f.properties.from_station_code,
    to: f.properties.to_station_name,
    toCode: f.properties.to_station_code,
  }));

  // Fetch stations.json
  const stationsRaw = JSON.parse(fs.readFileSync('data/stations-raw.json', 'utf-8'));
  const stations: StationEntry[] = stationsRaw.features.map((f: any) => ({
    code: f.properties.code,
    name: f.properties.name,
    state: f.properties.state,
    zone: f.properties.zone,
    latitude: f.geometry.coordinates[1],
    longitude: f.geometry.coordinates[0],
  }));

  return { trains, stations };
}

async function augmentFromRailRadar(apiKey: string): Promise<TrainEntry[]> {
  const res = await fetch('https://api.railradar.in/v1/lookup/trains', {
    headers: { 'Authorization': `Bearer ${apiKey}` }
  });
  const data = await res.json();
  
  return Object.entries(data.data).map(([number, name]) => ({
    number,
    name: name as string,
    from: '', fromCode: '',
    to: '', toCode: '',
  }));
}

// Merge, deduplicate, write to lib/trains-db.ts
```

---

## Comparison Matrix

| Criteria | datameet | RailRadar | NTES | Kaggle | TAG PDFs |
|----------|----------|-----------|------|--------|----------|
| **Trains** | ~3600 | ALL | ALL | ~13000 | ~3600 |
| **Stations** | ~7000 + coords | ALL | ~8000 | ~8000 | ~7000 |
| **Coordinates** | Yes | Via station lookup | No | Varies | No |
| **Freshness** | 2016 | Live | Live | Recent | Current timetable |
| **Cost** | Free | Free (50/day) | Free | Free (account) | Free |
| **Format** | JSON | REST API | Encrypted API | CSV/JSON | SQLite |
| **Legal** | CC0 | Public API | Unofficial | CC0 | Public data |
| **Effort** | 5 min | 2 hours | 4-8 hours | 30 min | 4-6 hours |

---

## Final Recommendation

1. **Start with datameet/railways** for 7000 stations with GPS coordinates (instant, CC0 license)
2. **Sign up for RailRadar** free tier and fetch `/lookup/trains` for complete current train list
3. **Download Kaggle dataset** as supplementary train data
4. **Use NTES only for live tracking** (your existing code), not for bulk enumeration

This gives you ~7000 stations with coordinates + ~3600+ current trains in under 2 hours of work, with zero legal risk.
