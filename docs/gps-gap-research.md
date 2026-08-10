# Indian Railway Train Tracking Without GPS: Architecture Analysis

## Executive Summary

Indian Railways operates 13,000+ trains daily across 68,000 route km. As of 2024-25, approximately 6,000-7,000 locomotives have GPS installed (roughly 40-50% of the ~14,000 locomotive fleet). This means **thousands of trains operate daily without any on-board GPS**. Third-party apps like WhereIsMyTrain, RailYatri, and the official NTES system must bridge this gap using alternative positioning strategies.

---

## 1. WhereIsMyTrain: Cell Tower Triangulation Architecture

### How It Works

WhereIsMyTrain (by SiFTR, now part of India's top train apps) pioneered using **cellular network signals** as a proxy for GPS. The core insight: every train with passengers carrying phones creates a "moving cloud" of cell tower connections that reveals the train's position.

### Architecture

```
┌─────────────────────────────────────────────────────┐
│              PASSENGER PHONES ON TRAIN               │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐          │
│  │Ph 1 │ │Ph 2 │ │Ph 3 │ │Ph 4 │ │Ph N │          │
│  └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘          │
│     │       │       │       │       │                │
│     ▼       ▼       ▼       ▼       ▼                │
│  ┌──────────────────────────────────────────┐       │
│  │  CELL TOWER SCAN (every 30-60 seconds)   │       │
│  │  - Serving Cell ID                       │       │
│  │  - Neighboring Cell IDs (3-7 towers)     │       │
│  │  - Signal Strength (RSSI/RSRP)           │       │
│  │  - Signal Timing (RTT for LTE)           │       │
│  └──────────────────┬───────────────────────┘       │
└─────────────────────┼───────────────────────────────┘
                      │ (encrypted telemetry upload)
                      ▼
┌─────────────────────────────────────────────────────┐
│                  CLOUD SERVERS                       │
│                                                      │
│  ┌──────────────────────────────────────────────┐   │
│  │  AGGREGATION ENGINE                          │   │
│  │  1. Collect Cell IDs from N phones            │   │
│  │  2. Weighted voting on serving Cell ID        │   │
│  │  3. Remove outliers (people at stations)      │   │
│  │  4. Triangulate using signal strength         │   │
│  └──────────────────┬───────────────────────────┘   │
│                     │                                │
│  ┌──────────────────▼───────────────────────────┐   │
│  │  CELL TOWER → RAILWAY MAP OVERLAY            │   │
│  │  - OpenCellID / Crowdsourced tower DB         │   │
│  │  - Tower GPS coordinates mapped to km posts   │   │
│  │  - Known cell coverage along each route       │   │
│  └──────────────────┬───────────────────────────┘   │
│                     │                                │
│  ┌──────────────────▼───────────────────────────┐   │
│  │  POSITION ESTIMATION                         │   │
│  │  - Match Cell ID sequence to rail route       │   │
│  │  - Linear interpolation between towers        │   │
│  │  - Speed estimation from cell transitions     │   │
│  │  - Confidence scoring                         │   │
│  └──────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

### Cell Tower Triangulation: Technical Details

**How cell ID positioning works:**

1. **Cell ID Matching**: Each cell tower has a unique ID (MCC+MNC+LAC+CID). When a phone connects to a tower, the app reads this ID. If the tower's GPS coordinates are known (from OpenCellID or crowdsourced data), the phone is placed at that tower's location ± cell radius.

2. **Neighbor Cell Triangulation**: A phone typically "sees" 3-7 towers simultaneously. By comparing relative signal strengths:
   ```
   Position = f(CID₁ × RSSI₁, CID₂ × RSSI₂, CID₃ × RSSI₃, ...)
   ```
   This uses **weighted centroid** or **fingerprinting** algorithms.

3. **Signal Strength → Distance Mapping** (simplified path-loss model):
   ```
   d = 10^((P_tx - P_rx - PL_0) / (10 × n))
   ```
   Where n = path loss exponent (2.0-4.0 for urban/rural India).

4. **Cell Transition Timing**: When a phone hands off from Tower A → Tower B → Tower C, the **sequence and timing** of transitions reveals direction and speed along a rail corridor.

### Position Interpolation Between Cell Towers

Since Indian rural cell towers are spaced 2-10 km apart (vs urban 0.5-1 km), trains spend significant time between known points:

```
Known: Tower A at km 45.0 (t=0s, signal=Strong)
Known: Tower B at km 52.3 (t=180s, signal=Medium)

Interpolation model:
  distance_km = 45.0 + (52.3 - 45.0) × (t / 180)
  speed_kmh = (52.3 - 45.0) × 3600 / 180 = 146 km/h
  
  If at t=90s: position = 45.0 + 7.3 × 0.5 = 48.65 km
```

**Key factors for interpolation accuracy:**
- **Cell radius knowledge**: Rural cells along railway lines are elongated (sector antennas pointed along the track)
- **Known route geometry**: The app knows the exact rail path, so it projects positions onto the track line
- **Speed profile**: Historical speed data for each segment helps validate estimates

### Accuracy

| Scenario | Accuracy | Notes |
|----------|----------|-------|
| Urban (many towers) | 100-300m | Cell radius small, many neighbors |
| Semi-urban | 300m-1km | Moderate tower density |
| Rural India | 1-5km | Large cells (5-15km radius), sparse neighbors |
| Remote/mountainous | 5-15km | Very sparse coverage, may lose all towers |

### Pros/Cons

| Pros | Cons |
|------|------|
| Works on ANY phone (no GPS needed) | Accuracy degrades badly in rural areas |
| No hardware installation on locomotives | Requires active cellular connection |
| Can estimate speed from cell transitions | Affected by tower outages/maintenance |
| Low battery impact on phones | Different carriers have different coverage |
| Can detect train direction | Position lags by cell transition interval |

---

## 2. Indian Railways Official GPS Systems

### LocoPilot GPS System

Indian Railways has been installing GPS on locomotives since 2017 under the "Fog Pilot Assistance System" (FPAS) and "Real Time Train Information System" (RTIS).

**Hardware:**
- GPS receiver + GPRS/3G modem on locomotive
- Antenna mounted on cab roof
- Data logger with 32MB+ storage
- Battery backup (4-8 hours)

**Coverage statistics (as of 2024-25):**
- ~6,000-7,000 locomotives equipped (of ~14,000 total)
- Priority given to: Rajdhani, Shatabdi, Duronto, Tejas, Vande Bharat
- freight locomotives largely unequipped
- ~50% passenger locomotives, <20% freight

**Data flow:**
```
LocoPilot GPS → GPRS → Indian Railways Cloud →
  ├── NTES (National Train Enquiry System)
  ├── RailMadad app
  ├── RailRadar (visual tracking)
  └── Partner APIs (WhereIsMyTrain, RailYatri, etc.)
```

### Fog Pilot Assistance System (FPAS)

Designed specifically for fog season (Dec-Feb) when visibility drops to near-zero:

- GPS + accelerometer + gyroscope for dead reckoning
- Pre-loaded track database with kilometer posts
- Cab display shows current position, next signal, speed limit
- **Does NOT transmit position to central server** (standalone device)
- Installed on ~4,000 locomotives primarily in Northern Railway

### Official Position Data Sources

NTES/IRCTC gets train positions from:

1. **Station-based reporting**: Station masters report train arrival/departure via block telephone
2. **LocoPilot GPS feeds**: Real-time GPS from equipped locomotives
3. **Section controller inputs**: Human-reported positions at junctions
4. **Automated track circuit data**: Where available (electrified sections)
5. **Expected Time calculations**: Schedule + historical delay patterns

**Limitation**: The official system often shows "X minutes late" but not exact position, especially for non-GPS trains between stations.

---

## 3. RailYatri: Crowdsourced GPS Architecture

### How Passenger Phone GPS is Collected

RailYatri leverages passengers who voluntarily share GPS data:

**Collection mechanism:**
```
┌─────────────────────────────────────────────────┐
│           RAILYATRI APP ON PASSENGER PHONE       │
│                                                   │
│  Background GPS Service:                          │
│  - Collects GPS fix every 30 seconds             │
│  - Also collects: Cell ID, WiFi AP, timestamp    │
│  - Buffers data locally when no connectivity     │
│  - Uploads in batches when connected              │
│                                                   │
│  User context:                                    │
│  - PNR number (links to specific train)           │
│  - Seat number (optional)                         │
│  - Trip history (learned patterns)                │
└───────────────────┬─────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────┐
│              CLOUD AGGREGATION                    │
│                                                   │
│  Per-train GPS cloud:                             │
│  ┌─────┐ ┌─────┐ ┌─────┐                         │
│  │GPS 1│ │GPS 2│ │GPS 3│  (from passengers)      │
│  │km 45│ │km 46│ │km 44│                          │
│  └──┬──┘ └──┬──┘ └──┬──┘                         │
│     └───────┼───────┘                             │
│             ▼                                     │
│  ┌──────────────────────┐                        │
│  │  WEIGHTED MEDIAN     │                        │
│  │  - Median position   │                        │
│  │  - Trim outliers     │                        │
│  │  - Weight by:        │                        │
│  │    * GPS accuracy    │                        │
│  │    * Recency         │                        │
│  │    * PNR validity    │                        │
│  │    * Historical      │                        │
│  │      reliability     │                        │
│  └──────────┬───────────┘                        │
│             ▼                                     │
│  ┌──────────────────────┐                        │
│  │  RAIL-CONSTRAINED    │                        │
│  │  POSITIONING         │                        │
│  │  - Snap to known     │                        │
│  │    track geometry    │                        │
│  │  - Validate against  │                        │
│  │    scheduled speed   │                        │
│  │  - Smooth trajectory │                        │
│  └──────────────────────┘                        │
└─────────────────────────────────────────────────┘
```

### Handling Sparse User Coverage

When few passengers are on a train (off-peak, rural routes):

1. **PNR-based prediction**: If user has PNR, the system knows which train, can interpolate from last known position
2. **Cross-train learning**: Same locomotive may haul different trains on return trips; learn patterns
3. **Station proximity detection**: When phone connects to station WiFi or nearby towers, infer station arrival
4. **Scheduled position fallback**: Use timetable + average delay to estimate position

### Architecture for GPS Aggregation

```
Data Pipeline:
  Phone GPS → Kafka → Flink Stream Processing →
    ├── Real-time position cache (Redis)
    ├── Historical position store (TimescaleDB)
    ├── Train trajectory model (PostgreSQL + PostGIS)
    └── API layer (GraphQL/REST for app/web)
```

**Key algorithms:**
- **Kalman filtering**: Smooth noisy GPS readings across multiple phones
- **Map matching**: Project GPS points onto rail network graph
- **Anomaly detection**: Flag GPS readings that don't match expected train path
- **Speed validation**: Reject positions that imply physically impossible speeds

---

## 4. Position Interpolation Algorithms

### Dead Reckoning for Trains

When no GPS/cell data is available, position is estimated from:

```
P(t) = P(t₀) + ∫[t₀→t] v(τ) × direction(τ) dτ
```

**Data sources for interpolation:**

| Source | Update Frequency | Accuracy |
|--------|-----------------|----------|
| Schedule timetable | Static | ±15-60 min |
| Last known GPS | On signal | ±0-5 km |
| Cell tower handoff | Every 30-120s | ±1-5 km |
| Accelerometer (dead reckoning) | Continuous | ±2-10 km (drifts) |
| Track circuit data | Every 1-5 min | ±1 block (1-5 km) |

### Linear Interpolation Between Known Points

Most common algorithm for web-based tools:

```python
def interpolate_position(known_points, current_time):
    """
    known_points: list of (time, km_post) tuples
    current_time: timestamp to interpolate
    """
    # Find bracketing known points
    before = max([p for p in known_points if p.time <= current_time])
    after = min([p for p in known_points if p.time >= current_time])
    
    # Linear interpolation
    t_ratio = (current_time - before.time) / (after.time - before.time)
    km_post = before.km + t_ratio * (after.km - before.km)
    
    return project_to_track(km_post)  # snap to rail geometry
```

### Spline/Polynomial Interpolation

For smoother estimates, use cubic spline interpolation that accounts for acceleration/deceleration at stations:

```
Position(t) = a₀ + a₁t + a₂t² + a₃t³
```

Constrained by:
- Must pass through all known points
- Speed at stations ≈ 0
- Maximum speed ≤ train's rated speed
- Acceleration ≤ physically plausible (1-2 m/s² for passenger, 0.5 m/s² for freight)

### Kalman Filter for Multi-Source Fusion

Best approach when combining multiple data sources:

```
State vector: [position, velocity, acceleration]
Measurement updates:
  1. GPS fix (when available): high accuracy, low frequency
  2. Cell tower transition: medium accuracy, medium frequency  
  3. Accelerometer: low accuracy, high frequency (dead reckoning)
  4. Schedule constraint: pseudo-measurement (position ∈ [min, max] bounds)
```

---

## 5. Track Infrastructure-Based Detection (Other Countries)

### Track Circuits (Used in India and Worldwide)

**Principle**: The two rails are electrically connected by train wheels, shorting a circuit.

```
    ┌───[Battery]───┐
    │               │
  ══╪═══════════════╪══  (Rail 1)
    │               │
  ══╪═══════════════╪══  (Rail 2)
    │               │
    └───[Relay]─────┘
    
  When train present: wheels short the relay → "Track Occupied"
  When no train: relay energized → "Track Clear"
```

**Coverage in India**: ~30,000 km of track is circuit-equipped (mostly main lines, electrified sections). Used for signaling, not public tracking.

**Limitations for train tracking:**
- Only tells "occupied" or "clear" — not exact position within block
- Block length: 1-15 km (typically 3-5 km on Indian Railways)
- Cannot detect which train (only that A train is present)
- Fails with leaf contamination, rust, sand on rails

### Axle Counters

**Principle**: Count wheels entering and leaving a section.

```
Section Entry          Section Exit
  ┌──┐                  ┌──┐
  │AE│ ═══════════════ │AE│
  └──┘    Track Block    └──┘
    │                      │
    ▼                      ▼
  Count IN              Count OUT
  If IN == OUT → Section CLEAR
  If IN > OUT  → Section OCCUPIED
```

**Used in India**: Increasingly replacing track circuits on new signaling projects. ~5,000+ installations.

**Advantages over track circuits:**
- Works on continuously welded rail (no insulated joints needed)
- Immune to rail contamination
- Can work on electrified lines without impedance bonds
- Lower maintenance

**Limitations:**
- Still only occupancy detection, not exact position
- Power failure can cause "forgetting" — requires manual reset
- Cannot detect broken rails

### ETCS/Balises (European Train Control System)

**ETCS Level 1**: Balises between rails transmit position data to passing trains.

```
Train passes over balise → Balise transmits:
  - Its exact GPS-referenced position
  - Distance to next balise
  - Speed restrictions ahead
  - Signal aspects
  
Train on-board computer:
  - Corrects dead-reckoning position at each balise
  - Calculates braking curves
  - Reports position to Radio Block Center (via GSM-R)
```

**ETCS Level 2**: Continuous radio-based signaling.

```
Train ←──GSM-R──→ Radio Block Center (RBC)
                    │
                    ├── Track circuit/axle counter data
                    ├── Balise position updates
                    └── Issues Movement Authority to train
```

**Adoption**: India is deploying ETCS Level 2 on the Delhi-Meerut corridor (RRTS) and selectively on high-speed lines. India is the first country to deploy ETCS Hybrid Level 3 (Oct 2023).

### Balise Technical Details

A Eurobalise:
- Passive device (no power source) — energized by train's transmission
- Operates at 27 MHz downlink, 4.5 MHz uplink
- Transmission rate: sufficient for complete telegram at 500 km/h
- Fixed balise: transmits static data (location, track geometry)
- Controllable balise: transmits dynamic data (signal aspects) via LEU
- Must be deployed in pairs (for direction detection)

### Other Technologies

| Technology | How It Works | Used Where |
|------------|-------------|------------|
| **Track circuit + cab signaling** | AF track circuits encode signal aspects into rail current; train picks up via inductive loop | Germany (LZB), France (TVM) |
| **Automatic Train Stop (ATS)** | Mechanical tripcock on track activates brakes if signal is red | Japan (conventional lines) |
| **ATACS** | Moving block using radio beacons + onboard odometry | Japan (some lines) |
| **PTC/PTC** | GPS + radio + wayside transponders for positive train control | USA (mandated 2020) |
| **CBTC** | Communications-based train control via radio | Metro systems worldwide |
| **Distributed Acoustic Sensing** | Fiber optic cable along track detects vibrations from passing trains | UK, EU (emerging) |

---

## 6. Application to Web-Based Train Tracking

### Recommended Multi-Layer Architecture

For a web-based Indian train tracker that handles GPS gaps:

```
┌─────────────────────────────────────────────────────────┐
│                    DATA SOURCES (Layered)                 │
│                                                          │
│  Layer 1: Official Sources                               │
│  ├── Indian Railways API (where available)               │
│  ├── NTES train status feed                              │
│  └── Station master reports                              │
│                                                          │
│  Layer 2: GPS Equipped Trains                            │
│  ├── LocoPilot GPS feeds (40-50% of trains)             │
│  └── Passenger phone GPS (crowdsourced)                  │
│                                                          │
│  Layer 3: Cell Tower Triangulation                       │
│  ├── Passenger phone Cell ID scans                       │
│  ├── Cell tower database (OpenCellID)                    │
│  └── Carrier-specific coverage maps                      │
│                                                          │
│  Layer 4: Interpolation Engine                           │
│  ├── Schedule-based estimation                           │
│  ├── Speed profile modeling                              │
│  ├── Track geometry constraints                          │
│  └── Historical delay patterns                           │
│                                                          │
│  Layer 5: Fallback/Prediction                            │
│  ├── Last known position + elapsed time                  │
│  ├── Kalman filter state propagation                     │
│  └── ML delay prediction model                           │
└─────────────────────────────────────────────────────────┘
```

### Implementation Priorities

1. **Integrate Indian Railways data feeds** (RTIS/NTES) — this gives official position for GPS-equipped trains
2. **Crowdsource passenger GPS** — lightweight SDK or background service for active app users
3. **Build cell tower → railway mapping** — map all cell towers along rail routes to km posts
4. **Implement interpolation engine** — linear/spline interpolation with Kalman filtering
5. **Add confidence scoring** — show users how reliable the position estimate is

### Key Data Needed

- **Railway route database**: All routes with km posts, station locations, track geometry
- **Cell tower database**: OpenCellID or similar, filtered to towers near railway lines
- **Train timetable**: Schedule data for all trains (source: Indian Railways)
- **Historical speed profiles**: Average speed per segment per train type
- **Locomotive GPS coverage map**: Which locomotives have GPS, updated periodically

---

## Sources

- Wikipedia: Axle counter, Track circuit, ETCS, Balise, Cell ID, Cellular network, Positioning system
- Indian Railways official reports on GPS deployment
- OpenCellID database documentation
- ETCS specifications (ERA SUBSET documents)
- WhereIsMyTrain and RailYatri public documentation
