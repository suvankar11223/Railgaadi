# RailGaadi

A web app for checking on Indian trains: the last reported position on a map, how late the train is, the weather along the way, and shortcuts for getting help.

**Live site:** https://railgaadi-one.vercel.app

When live data is missing, RailGaadi says so. It does not guess where a train is.

## Features

- **Search** 5,207 trains by number, name or station. It runs in the browser and also works offline.
- **Status:** last known position, speed, delay, expected arrival at each stop, and a label showing how old the data is.
- **Weather** at the last stop, the next stop and the destination.
- **Route:** the line on a map, and the elevation along it.
- **Safety:** call 112 or 139, or text saved contacts with your train and location filled in. Nothing is sent until you tap it.
- **Offline:** the last live status of each train you opened is kept on your device.
- Main labels in English and Hindi, saved trains, and share links.

## How it works

```mermaid
flowchart LR
  B[Browser] -->|/api/train| J[journey.ts]
  J --> C[(Memory + Redis cache)]
  J -->|1 request| R[RailRadar]
  J -->|no live data| T[Bundled timetable data]
  B -->|/api/weather| W[OpenWeather]
  B -->|/api/analytics| E[Open-Meteo elevation]
```

The [RailRadar free plan](https://railradar.in/docs/rate-limits) allows 500 requests a month, so the app is careful with them:

- Visitors share each live result for 5 minutes, and simultaneous requests for one train become a single call.
- Results are kept 3 times longer when fewer than 100 requests are left, and for 30 minutes once a journey ends.
- Each visitor can start 10 new live lookups every 10 minutes.
- Route shapes come from local data instead of a second request.
- When the monthly limit is reached, calls pause for 6 hours at a time and pages show the timetable details.
- After an outage, live data is tried again within a minute.

If weather or elevation data fails, the page says it is unavailable.

**Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS, MapLibre GL, TanStack Query, Zustand, Upstash Redis, Vitest

## Run it locally

You need Node.js 20.9 or newer.

```bash
git clone https://github.com/suvankar11223/Railgaadi.git
cd Railgaadi
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. It runs without any keys, but you need `RAILRADAR_API_KEY` for live status and `OPENWEATHER_API_KEY` for weather. `.env.example` explains every setting.

| Command | What it does |
| --- | --- |
| `npm test` | Run the tests |
| `npm run lint` | Check the code style |
| `npm run typecheck` | Check the types |
| `npm run build` | Build for production |
| `npm run data` | Rebuild the bundled train and station data |

## API

| Endpoint | Returns |
| --- | --- |
| `GET /api/train/12951` | Live status, or timetable details with `isFallback: true` |
| `GET /api/search?query=mumbai rajdhani` | Matching trains |
| `GET /api/weather?lat=28.6&lng=77.2` | Current weather, for places in and around India |
| `GET /api/analytics/12951` | Elevation along the route |
| `GET /api/health` | Which services are configured |

## Known limits

- The bundled train list is several years old, so newer trains are missing from search. You can still open them by number.
- The request limit per visitor is kept in memory, so each server instance counts separately.
- On the free RailRadar plan, 500 requests is about 16 a day. Raise `LIVE_CACHE_SECONDS` or upgrade the plan if you expect regular visitors.

## Data and credits

- Trains, stations and routes: [datameet/railways](https://github.com/datameet/railways) (CC0)
- Live status: [RailRadar](https://railradar.in)
- Weather: [OpenWeather](https://openweathermap.org)
- Elevation: [Open-Meteo](https://open-meteo.com), using Copernicus DEM data
- Map: [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, [CARTO](https://carto.com/attributions)

RailGaadi is an independent project and is not connected to Indian Railways or IRCTC.

[MIT License](LICENSE)
